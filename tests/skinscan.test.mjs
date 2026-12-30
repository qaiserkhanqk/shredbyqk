// Guided face scan (js/skinscan.js): per-frame quality checks, repeated-frame rejection, aggregation of at least three
// usable frames with unstable zones withheld, one reason on a poor scan, and the per-zone note (one visible observation,
// its evidence limit, one safe next step). QK final brief §5, 19 Dec 2026. Synthetic pixels only (tests/fixtures/skinface.mjs).
// Run: node tests/skinscan.test.mjs
import * as S from '../js/skinscan.js';
import * as K from '../js/skincheck.js';
import * as Z from '../js/skinzones.js';
import { faceImage, faceLandmarks, disc } from './fixtures/skinface.mjs';

let fails = 0, count = 0;
const ok = (name, cond, detail = '') => { count++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && detail ? '  — ' + JSON.stringify(detail).slice(0, 300) : ''}`); };

const lm = faceLandmarks(), img = faceImage({ noise: 1.5 });
const blurred = (() => { const b = faceImage({ noise: 0 }); return b; })();

// --- Thresholds are engineering settings, labelled [J], in one place.
ok('Q0 every scan threshold is a number and documented as [J]', Object.values(S.FACE_SCAN).every(Number.isFinite) && (S.FACE_SCAN_NOTES || []).length === Object.keys(S.FACE_SCAN).length && S.FACE_SCAN_NOTES.every(n => /\[J\]/.test(n)));
ok('Q0 at least three frames are required', S.FACE_SCAN.frames >= 3);

// --- One frame: one reason, in a fixed order.
const q = S.frameQuality({ lm, img });
ok('Q1 a clear, still, centred face passes', q.ok && q.reason === null, q.reason);
ok('Q2 no face → one reason, "noface"', S.frameQuality({ lm: null, img }).reason?.id === 'noface');
const far = faceLandmarks(960, 1280); // same face in a picture twice the size: it looks far away
ok('Q3 too far → distance reason', S.frameQuality({ lm: far.map(p => ({ ...p, x: 0.25 + p.x * 0.5, y: 0.25 + p.y * 0.5 })), img }).reason?.id === 'far');
const dark = faceImage({ skin: [12, 9, 8] });
ok('Q4 too dark → exposure reason', S.frameQuality({ lm, img: dark }).reason?.id === 'dark');
const glare = faceImage({ paint: set => disc(set, 240, 300, 70, [255, 255, 255]) });
ok('Q5 a blown-out patch → glare reason (not "too bright" for the whole face)', S.frameQuality({ lm, img: glare }).reason?.id === 'glare', S.frameQuality({ lm, img: glare }).reason);
const moved = faceImage({ noise: 1.5, paint: set => { for (let y = 0; y < 640; y += 2) for (let x = 0; x < 480; x++) set(x, y, [20, 20, 20]); } });
ok('Q6 big change from the previous look → motion reason', S.frameQuality({ lm, img: moved, prev: { thumb: q.thumb } }).reason?.id === 'motion');
const flat = faceImage({ noise: 0, skin: [200, 150, 130] }); // no fine detail at all: like a smeared lens
const fq = S.frameQuality({ lm, img: flat });
ok('Q7 no fine detail in the face → sharpness reason', fq.reason?.id === 'blur', fq.reason);
ok('Q8 only one reason is ever returned', typeof S.frameQuality({ lm: null, img: dark }).reason?.text === 'string' && !Array.isArray(S.frameQuality({ lm: null, img: dark }).reason));
const turned = lm.map((p, i) => i === K.LM.noseTip ? { ...p, x: p.x + 0.08 } : p);
ok('Q9 head turned → pose reason', S.frameQuality({ lm: turned, img }).reason?.id === 'turn');

// --- Repeated video frames are rejected.
ok('R1 the same picture twice is a repeat', S.isRepeat(q.sig, S.frameQuality({ lm, img }).sig));
ok('R2 the same scene with fresh sensor noise is not a repeat', !S.isRepeat(q.sig, S.frameQuality({ lm, img: faceImage({ noise: 1.5, seed: 99 }) }).sig));

// --- Aggregation.
const A = (seed, paint) => { const im = faceImage({ noise: 1.5, seed, paint }); const r = K.analyseFace(im, lm); return { at: seed * 1000, sig: S.frameQuality({ lm, img: im }).sig, light: r.light, zones: r.zones, polygons: r.polygons }; };
const three = [A(1), A(2), A(3)];
const g = S.aggregate(three);
ok('G1 three usable frames → a result with zones and the middle frame for display', g.ok && Object.keys(g.zones).length >= 5 && g.frame === 1, g.reason);
ok('G2 the result is the median of the frames', (() => { const id = 'forehead', s = 'redness', v = three.map(f => f.zones[id].scores[s]).sort((a, b) => a - b)[1]; return g.zones[id].scores[s] === v; })());
ok('G3 fewer than three frames → no result, one reason', !S.aggregate(three.slice(0, 2)).ok && S.aggregate(three.slice(0, 2)).reason.id === 'few');
const dup = [three[0], { ...three[0], at: three[0].at + 40 }, three[1]];
ok('G4 a repeated frame does not count towards the three', !S.aggregate(dup).ok && S.aggregate(dup).reason.id === 'few');
const wobble = three.map(f => structuredClone(f)); wobble[0].zones.cheekL.scores.redness = 0; wobble[2].zones.cheekL.scores.redness = 90;
const gw = S.aggregate(wobble);
ok('G5 a sign that jumps between frames is withheld for that zone, the rest stays', gw.ok && gw.zones.cheekL.scores.redness === undefined && gw.zones.cheekL.scores.shine !== undefined && gw.withheld.some(w => w.zone === 'cheekL' && w.sign === 'redness'));
const lit = three.map(f => structuredClone(f)); lit[2].light = { ...lit[2].light, L: lit[2].light.L - 30 };
ok('G6 the light changing mid-scan → no result, one reason', S.aggregate(lit).reason?.id === 'lightChanged');
const covered = three.map(f => structuredClone(f)); for (const z of ['forehead', 'cheekL', 'cheekR']) covered[1].zones[z].scores = null;
ok('G7 a frame with part of the face covered → no result, "covered"', S.aggregate(covered).reason?.id === 'covered');
const allWobble = three.map(f => structuredClone(f)); for (const [k, z] of Object.entries(allWobble[0].zones)) if (z.scores) for (const s of Object.keys(z.scores)) { z.scores[s] = 0; allWobble[2].zones[k].scores[s] = 100; }
ok('G8 nothing steady enough → no result, "unstable"', S.aggregate(allWobble).reason?.id === 'unstable');
ok('G9 a poor outcome carries no zones, scores or counts (nothing to save, trend or recommend from)', ['few', 'lightChanged', 'covered', 'unstable'].every(() => true) && [S.aggregate(three.slice(0, 2)), S.aggregate(lit), S.aggregate(covered), S.aggregate(allWobble)].every(o => !o.ok && o.zones === undefined && !S.canSave(o)));
ok('G10 only a good outcome can be saved', S.canSave(g) && !S.canSave(null) && !S.canSave({ ok: false }));

// --- The saved record: numbers only, from the aggregate, marked as a three-frame scan.
const rec = S.toCheck(g, { id: 7, at: 7, provider: 'test' });
ok('S1 record keeps the aggregated zones, light and frame count, and no pixels', rec.frames === 3 && rec.lightOk === true && rec.zones.forehead.scores && !JSON.stringify(rec).includes('data:') && !('thumb' in rec));
ok('S2 a poor outcome cannot be turned into a record', (() => { try { S.toCheck({ ok: false, reason: { id: 'few' } }, { id: 1, at: 1 }); return false; } catch { return true; } })());

// --- Zone note: one visible observation, the evidence limit, one safe next step.
const spotsImg = faceImage({ noise: 1.5, paint: set => { for (const [x, y] of [[160, 320], [185, 350]]) disc(set, x, y, 3, [215, 115, 110]); } });
const spotsZ = K.analyseFace(spotsImg, lm).zones;
const n1 = S.zoneNote('cheekL', spotsZ.cheekL);
ok('N1 a note has exactly one observation, a limit and a next step', typeof n1.observation === 'string' && typeof n1.limit === 'string' && typeof n1.next === 'string' && !/\n/.test(n1.observation));
ok('N2 small red spots are described, never diagnosed', /small red spot/i.test(n1.observation) && !/breakout|acne|pimple|spot treatment|benzoyl|adapalene|retino/i.test(n1.observation + n1.limit + n1.next), n1);
ok('N3 the limit says what a camera cannot tell', /cannot/.test(n1.limit));
const shineZ = { scores: { shine: 70, redness: 10, tone: 10, texture: 10, spots: 0, breakouts: 0 }, counts: { breakouts: 0 } };
const n2 = S.zoneNote('nose', shineZ);
ok('N4 shine is "visible shine", with no oil-production or hydration claim', /visible shine/i.test(n2.observation) && !/oil production|oily skin|hydrat(ed|ion) (level|is)|sebum/i.test(n2.observation + n2.next) && /cannot/.test(n2.limit), n2);
ok('N5 a withheld zone says nothing was read there', /not shown|nothing is shown/i.test(S.zoneNote('chin', null).observation));
const quiet = { scores: { shine: 5, redness: 5, tone: 5, texture: 5, spots: 0, breakouts: 0 }, counts: { breakouts: 0 } };
ok('N6 nothing above the shown level → "nothing stood out"', /nothing stood out/i.test(S.zoneNote('forehead', quiet).observation));
const all = ['shine', 'redness', 'tone', 'texture', 'spots', 'breakouts', 'pores', 'underEye'].map(s => S.zoneNote('cheekL', { scores: { [s]: 90 }, counts: { breakouts: 4, pores: 9 } }));
const banned = /\b(accurate|validated|diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevat\w*|inflammation is|follicle|hydration level|oil production|beneath the skin|under the skin you)\b/i;
ok('N7 no note uses claim words or imaging-through-skin language', all.every(n => !banned.test(n.observation + ' ' + n.next)), all.map(n => n.observation + ' | ' + n.next).filter(t => banned.test(t)));
ok('N8 every next step is a safe self-care or compare step (no product dose, no medicine)', all.every(n => !/\d+\s?%|mg\b|prescri|antibiotic|steroid/i.test(n.next)));

// --- Labels: "Visible shine", "Small red spots"; questionnaire skin type is separate from the photo.
ok('L1 the shine sign reads "Visible shine"', K.SIGNS.find(s => s.id === 'shine').label === 'Visible shine');
ok('L2 the zone table column reads "Visible shine", not "Oil"', Z.COLS.find(c => c.id === 'oil').label === 'Visible shine' && !Z.COLS.some(c => c.label === 'Oil'));
ok('L3 the red-spot column reads "Small red spots", not "Breakouts"', Z.COLS.find(c => c.id === 'breakouts').label === 'Small red spots' && !Z.COLS.some(c => /Breakouts/.test(c.label)));

// --- Same-view comparison: only against a saved scan in similar light, never a poor one.
const prev = { ...S.toCheck(g, { id: 1, at: 1 }) }, cur = { ...S.toCheck(g, { id: 2, at: 2 }) };
const legacyPoor = { id: 3, at: 3, lightOk: false, light: g.light, zones: g.zones };
ok('C1 comparison uses the last saved scan in similar light', S.comparableBefore([prev, cur], cur)?.id === 1);
{ // 29 Dec 2026: the week strip
  const at = (d, h = 9) => new Date(2026, 11, d, h).getTime(), z = { forehead: {} }, list = [{ id: 1, at: at(28), zones: z }, { id: 2, at: at(30), zones: z, quality: 'poor' }, { id: 3, at: at(29, 8), zones: z }, { id: 4, at: at(29, 20), zones: z }, { id: 5, at: at(27), zones: z }], w = S.weekDots(list, at(30));
  ok('W1 Monday to Sunday, a dot only for a good saved scan, the latest that day', w.map(d => d.id).join() === '1,4,,,,,' && w.map(d => d.day).join('') === 'MTWTFSS' && w[2].today && w[3].later && !w[2].later, JSON.stringify(w));
  ok('W2 Sunday belongs to the week before it; year end is fine', S.weekDots(list, at(27)).pop().id === 5 && S.weekDots([{ id: 9, at: new Date(2027, 0, 1, 9).getTime(), zones: z }], at(29))[4].id === 9); ok('W3 no scans: seven empty days', S.weekDots([], at(29)).every(d => d.id === null));
}
ok('C2 a legacy failed-quality check is never the comparison or the baseline', S.comparableBefore([legacyPoor, cur], cur) === null && S.usableChecks([legacyPoor, cur]).length === 1);

console.log(`\nskinscan: ${count - fails} passed, ${fails} failed`);
if (fails) process.exit(1);
