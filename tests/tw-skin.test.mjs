// Digital Twin brief, section 07, requirement 16: skin, scalp and hair (25 Dec 2026).
// The audited fault (validation-kit/cross-probe.mjs, X4): the same synthetic face with brightness noise of SD 0, 1.5,
// 3, 6, 10 and 14 went from forehead texture 0 to 100 and from 0 to 252 small dark dots, while the lighting check
// passed and the pictures counted as "similar light". Camera grain was being read as skin.
// The rule now (js/skincheck.js GRAIN): the picture's own grain is measured; fine detail is not read from a grainy
// picture (unknown, never zero); a heavily grainy picture is refused with a retake; nothing unread is compared,
// trended or turned into a suggestion. Controls: real change still reads, an unchanged face stays "about the same",
// blur, compression, exposure, camera and skin tone. Synthetic pixels only (tests/fixtures/skinface.mjs).
// Run: TZ=Asia/Dubai node tests/tw-skin.test.mjs   and   TZ=Asia/Karachi node tests/tw-skin.test.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import * as K from '../js/skincheck.js';
import * as S from '../js/skinscan.js';
import * as C from '../js/skincare.js';
import * as R from '../js/skinroutine.js';
import * as CMP from '../js/skin-compare.js';
import * as SCALP from '../js/scalp.js';
import * as HA from '../js/hair.js';
import { faceImage, faceLandmarks, disc } from './fixtures/skinface.mjs';

let n = 0;
const ok = (name, cond, got) => { n++; assert.ok(cond, `${name}${got === undefined ? '' : '  got ' + JSON.stringify(got)}`); };
const lm = faceLandmarks(), run = o => K.analyseFace(faceImage(o), lm);
const NOW = new Date(2026, 11, 25, 12).getTime(), DAY = 864e5;
const SDS = [0, 1.5, 3, 6, 10, 14];

/* ---------- 1. The auditor's replay: the same face, six noise levels ---------- */
const byNoise = SDS.map(noise => ({ noise, r: run({ noise }) }));
const fore = x => x.r.zones.forehead;
ok('X4 clean picture: texture 0, no dots, grain ok', fore(byNoise[0]).scores.texture === 0 && fore(byNoise[0]).counts.pores === 0 && byNoise[0].r.grainLevel === 'ok');
ok('X4 SD 1.5 (the camera noise the scores assume): readable, and under the 8-point "about the same" step', byNoise[1].r.grainLevel === 'ok' && fore(byNoise[1]).scores.texture < 8 && fore(byNoise[1]).counts.pores === 0, fore(byNoise[1]).scores);
for (const x of byNoise.slice(2)) {
  ok(`X4 SD ${x.noise}: forehead texture is not read (null, not a number, not zero)`, fore(x).scores.texture === null && fore(x).unread.includes('texture'), fore(x).scores);
  ok(`X4 SD ${x.noise}: small dark dots are not counted`, fore(x).counts.pores === null && fore(x).scores.pores === null && fore(x).unread.includes('pores'), fore(x).counts);
  ok(`X4 SD ${x.noise}: the picture is marked grainy or heavy while the light check still passes`, ['grainy', 'heavy'].includes(x.r.grainLevel) && K.lightCheck(x.r.light).ok && K.similarLight(x.r.light, byNoise[0].r.light), x.r.grainLevel);
  ok(`X4 SD ${x.noise}: no face-level texture or dot figure`, K.faceScores(x.r.zones).texture === null && K.faceCounts(x.r.zones).pores === null);
}
for (const x of byNoise.slice(3)) ok(`X4 SD ${x.noise}: heavy grain, so no sign at all is a reading in any zone`, x.r.grainLevel === 'heavy' && Object.values(x.r.zones).every(z => !z.scores || Object.values(z.scores).every(v => v === null)), x.r.grainLevel);
ok('X4 across all six levels no texture figure reaches the "Some" level and no dot is ever counted', byNoise.every(x => Object.values(x.r.zones).every(z => !z.scores || ((z.scores.texture ?? 0) < 25 && (z.counts.pores ?? 0) === 0))));
ok('measured grain rises with the noise (it is the noise that is measured)', byNoise.every((x, i) => i === 0 || x.r.grain > byNoise[i - 1].r.grain), byNoise.map(x => x.r.grain));
ok('thresholds: fine below heavy, heavy twice fine, both labelled [J] with source 26 in the code', K.GRAIN.fine > 0 && Math.abs(K.GRAIN.heavy - 2 * K.GRAIN.fine) < 0.002 && /\[J\]/.test(fs.readFileSync(new URL('../js/skincheck.js', import.meta.url), 'utf8').split('Grain: is this picture')[1].slice(0, 3000)) && /40238107/.test(fs.readFileSync(new URL('../js/skincheck.js', import.meta.url), 'utf8')));
ok('grain boundary: at the threshold it is still read, just above it is not', K.grainLevel(K.GRAIN.fine) === 'ok' && K.grainLevel(K.GRAIN.fine + 0.001) === 'grainy' && K.grainLevel(K.GRAIN.heavy) === 'grainy' && K.grainLevel(K.GRAIN.heavy + 0.001) === 'heavy');
ok('a grain that could not be measured is unknown, never ok', K.grainLevel(NaN) === 'unknown' && K.grainLevel(undefined) === 'unknown' && K.pictureGrain({}).level === 'unknown' && K.pictureGrain(null).level === 'unknown');

/* ---------- 2. The guided scan: withhold, or ask for a retake ---------- */
const looksOf = (o, k = 3) => Array.from({ length: k }, (_, i) => { const img = faceImage({ ...o, seed: 7 + i * 13 }), q = S.frameQuality({ lm, img }), r = K.analyseFace(img, lm); return { at: i * 400, sig: q.sig, light: r.light, zones: r.zones, polygons: r.polygons }; });
const good = S.aggregate(looksOf({ noise: 1.5 })), grainy = S.aggregate(looksOf({ noise: 3 })), heavy = S.aggregate(looksOf({ noise: 6 }));
ok('scan at the assumed camera noise: a result, nothing withheld for grain', good.ok && !good.withheld.some(w => w.why === 'grain'), good.reason);
ok('grainy scan: a result, with texture and dots withheld for grain in every zone that has them', grainy.ok && grainy.withheld.filter(w => w.why === 'grain' && w.sign === 'texture').length >= 3 && Object.values(grainy.zones).every(z => z.scores.texture === undefined && z.scores.pores === undefined), grainy.reason || grainy.withheld);
ok('grainy scan: the result says fine detail was not read and asks for a retake; it never says nothing stood out', S.resultLines(grainy.zones).includes(K.GRAIN_TEXT.fine) && !S.resultLines(grainy.zones).some(l => /Nothing stood out/.test(l)) && /Retake/.test(K.GRAIN_TEXT.fine), S.resultLines(grainy.zones));
ok('grainy scan: a zone note says its fine detail could not be read, with a retake as the next step', S.zoneNote('forehead', grainy.zones.forehead).observation === K.GRAIN_TEXT.zone && /Retake/.test(S.zoneNote('forehead', grainy.zones.forehead).next));
ok('a clean scan still says "Nothing stood out" (control)', S.resultLines(good.zones).join() === 'Nothing stood out in this scan.', S.resultLines(good.zones));
ok('heavy scan: refused with one reason that asks for better light; no zones, scores or counts', heavy.ok === false && heavy.reason.id === 'grain' && /brighter, even light/.test(heavy.reason.text) && !('zones' in heavy), heavy);
ok('heavy scan cannot be saved', !S.canSave(heavy) && (() => { try { S.toCheck(heavy, { id: 1, at: NOW }); return false; } catch { return true; } })());
ok('one heavy look among three refuses the scan', S.aggregate([...looksOf({ noise: 1.5 }, 2), { ...looksOf({ noise: 10 }, 1)[0], at: 800 }]).reason?.id === 'grain');
for (const sd of [10, 14]) ok(`heavy scan SD ${sd}: refused`, S.aggregate(looksOf({ noise: sd })).reason?.id === 'grain');
const savedGood = S.toCheck(good, { id: 1, at: NOW - 30 * DAY }), savedGrainy = S.toCheck(grainy, { id: 2, at: NOW });
ok('the saved record keeps the grain figure and what was not read', Number.isFinite(savedGood.zones.forehead.grain) && savedGrainy.zones.forehead.unread.includes('texture') && savedGrainy.withheld.some(w => w.why === 'grain'));

// 31 Dec 2026: a sign left out because the face was too dark keeps that reason; "grain" is only for grain.
const dimScan = S.aggregate(looksOf({ noise: 0.65, skin: [92, 66, 55] }));
ok('a dark, clean scan: signs are left out for the light, never for grain', dimScan.ok && dimScan.withheld.some(w => w.why === 'dim') && !dimScan.withheld.some(w => w.why === 'grain'), dimScan.ok ? dimScan.withheld.slice(0, 6) : dimScan.reason);
ok('a grainy, bright scan is still called grain', grainy.withheld.every(w => w.why !== 'dim'), grainy.withheld.slice(0, 6));
ok('before the scan it asks for a clear face: glasses, mask, hair and hands', ['glasses', 'mask', 'hair', 'hands'].every(w => S.CLEAR_FACE.toLowerCase().includes(w)));
// 1 Jan 2027: the scanner reads a hat as skin, so both places that ask for a clear face name it.
{ const { GUIDE } = await import('../js/photo-guide.js'); const frame = GUIDE.face.steps.find(x => x.id === 'frame').text;
  ok('a hat is named too, on the scan and in the photo guide', [S.CLEAR_FACE, frame].every(t => /\bhat\b/i.test(t)));
  ok('the scan and the photo guide say it in the same words', frame.startsWith(S.CLEAR_FACE)); }

/* ---------- 3. Comparisons: nothing unread is compared ---------- */
const tr = K.trend([savedGood, savedGrainy]);
ok('clean then grainy: the comparison has no texture or dots row, and no row says more or less', !!tr.prev && !tr.rows.some(r => ['texture', 'pores'].includes(r.id)) && tr.rows.every(r => r.word === 'about the same'), tr.rows);
const ss = K.sinceStart([savedGood, savedGrainy]);
ok('since the first check: no texture row and no texture line', !ss.rows.some(r => r.id === 'texture') && !ss.series.some(x => x.id === 'texture'), ss.rows.map(r => r.id));
const raw = (o, at, id) => { const r = run(o); return { id, at, zones: r.zones, light: r.light, lightOk: true, quality: 'ok' }; };
const noisePair = K.trend([raw({ noise: 0 }, NOW - DAY, 'a'), raw({ noise: 14 }, NOW, 'b')]);
ok('the auditor\'s pair (SD 0 then SD 14) straight from the scorer: no row at all, so no "more visible"', noisePair.rows.length === 0, noisePair.rows);
for (const [a, b] of [[0, 1.5], [1.5, 0], [0, 2], [1, 2]]) {
  const t = K.trend([raw({ noise: a }, NOW - DAY, 'a'), raw({ noise: b, seed: 99 }, NOW, 'b')]);
  ok(`unchanged face, SD ${a} then SD ${b}: every sign "about the same"`, t.rows.length > 0 && t.rows.every(r => r.word === 'about the same'), t.rows.filter(r => r.word !== 'about the same'));
}
const legacy = { id: 'old', at: NOW - 60 * DAY, light: savedGood.light, lightOk: true, zones: Object.fromEntries(K.ZONES.map(z => [z.id, { scores: { texture: 90, redness: 10, tone: 10 }, counts: {} }])) };
const tl = K.trend([legacy, savedGood]);
ok('a scan saved before the grain check: its texture is not compared; its other signs are', !tl.rows.some(r => r.id === 'texture') && tl.rows.some(r => r.id === 'redness'), tl.rows.map(r => r.id));
ok('texture needs the usual 8 points plus the points the grain difference explains', K.changeWord('texture', 10, { a: { scores: {}, grain: 0 } }, { a: { scores: {}, grain: K.GRAIN.fine } }) === 'about the same' && K.changeWord('texture', 10, { a: { scores: {}, grain: 0.2 } }, { a: { scores: {}, grain: 0.2 } }) === 'more visible' && K.changeWord('redness', 8, {}, {}) === 'more visible' && K.changeWord('redness', 7, {}, {}) === 'about the same');

/* ---------- 4. True change still reads (positive controls) ---------- */
const lines = set => { for (let y = 120; y < 480; y += 8) for (let x = 100; x < 380; x++) set(x, y, [182, 132, 112]); };
const dots = set => { let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1200; i++) disc(set, 110 + Math.floor(r() * 260), 130 + Math.floor(r() * 330), 1, [160, 110, 90]); };
const before = raw({ noise: 1 }, NOW - 30 * DAY, 'a'), linesNow = raw({ noise: 1, paint: lines, seed: 31 }, NOW, 'b'), dotsNow = raw({ noise: 1, paint: dots, seed: 31 }, NOW, 'b');
ok('real fine lines on the same face: texture is read and the comparison says "more visible"', K.pictureGrain(linesNow.zones).level === 'ok' && K.trend([before, linesNow]).rows.find(r => r.id === 'texture')?.word === 'more visible', K.trend([before, linesNow]).rows);
ok('and the other way round reads "less visible"', K.trend([{ ...linesNow, at: NOW - 30 * DAY }, { ...before, at: NOW }]).rows.find(r => r.id === 'texture')?.word === 'less visible');
ok('real small dark dots are still counted on a clean picture', K.faceCounts(dotsNow.zones).pores >= 20 && K.pictureGrain(dotsNow.zones).level === 'ok', K.faceCounts(dotsNow.zones));
const red = raw({ noise: 1, paint: set => disc(set, 170, 340, 20, [225, 120, 115]), seed: 31 }, NOW, 'b');
ok('a real red patch still reads "more visible" (signs outside the grain gate are untouched)', K.trend([before, red]).rows.find(r => r.id === 'redness')?.word === 'more visible');

/* ---------- 5. Downstream: no suggestion from noise, and a gap is never "improved" ---------- */
for (const x of byNoise) {
  const fs_ = K.faceScores(x.r.zones), fc = K.faceCounts(x.r.zones), plan = C.skinPlan(fs_, fc, {}), why = JSON.stringify([plan.food, plan.habits, plan.moves].flat().map(i => i.why));
  ok(`SD ${x.noise}: the plan cites nothing from the picture`, !/your last check showed/.test(why), why.slice(0, 200));
  ok(`SD ${x.noise}: no habit, no concern and no routine finding from the picture`, C.habitsFor(fs_, fc).length === 0 && Object.keys(C.concernsFrom(x.r.zones)).length === 0 && Object.keys(R.findings({ zones: x.r.zones })).length === 0, C.concernsFrom(x.r.zones));
}
const noisyChecks = [0, 1, 2].map(i => raw({ noise: 14, seed: 3 + i }, NOW - (20 - i * 7) * DAY, 'n' + i));
ok('three heavily grainy pictures in a row never add a routine adjustment', R.persistent(noisyChecks, NOW).length === 0 && R.nextAdjustment(noisyChecks, { type: 'oily', sensitive: 'no', concerns: [], preg: 'no', rx: ['none'] }, {}, NOW).add == null && R.nextAdjustment(noisyChecks, { type: 'oily', sensitive: 'no', concerns: [], preg: 'no', rx: ['none'] }, {}, NOW).offer == null);
const adj = { id: 'x', rule: 'redness', recheckAt: NOW - DAY };
const rvUnread = R.review(adj, [{ ...noisyChecks[2], at: NOW }], NOW), rvClear = R.review(adj, [raw({ noise: 1 }, NOW, 'c')], NOW), rvStill = R.review(adj, [raw({ noise: 1, paint: set => { disc(set, 170, 340, 34, [228, 112, 108]); disc(set, 310, 340, 34, [228, 112, 108]); } }, NOW, 'c')], NOW);
ok('re-check on a picture that could not read the zone: unknown, asks for another photo, never "less of it showing"', rvUnread.due === true && !rvUnread.done && /could not read/.test(rvUnread.text) && !/Less of it/.test(rvUnread.text), rvUnread);
ok('re-check controls: a readable clear zone says less is showing; a readable red zone says still showing', rvClear.done && rvClear.still === false && rvStill.done && rvStill.still === true, [rvClear, rvStill]);

/* ---------- 6. Blur, compression, exposure, camera, skin tone ---------- */
const boxBlur = (im, rad = 2) => { const { data, width: w, height: h } = im, out = new Uint8ClampedArray(data.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) { let s = 0, k = 0; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; s += data[(yy * w + xx) * 4 + c]; k++; } out[(y * w + x) * 4 + c] = s / k; } return { data: out, width: w, height: h }; };
const sharpImg = faceImage({ noise: 1.5 }), blurImg = boxBlur(sharpImg, 3);
ok('blur: a sharp frame passes and the same frame blurred is refused for sharpness (hold steady, wipe the lens)', S.frameQuality({ lm, img: sharpImg }).ok && S.frameQuality({ lm, img: blurImg }).reason?.id === 'blur', S.frameQuality({ lm, img: blurImg }).reason);
ok('blur never raises texture or the dot count', (K.analyseFace(blurImg, lm).zones.forehead.scores.texture ?? 0) <= K.analyseFace(sharpImg, lm).zones.forehead.scores.texture && (K.analyseFace(blurImg, lm).zones.forehead.counts.pores ?? 0) === 0);
// Compression. The face scan reads pixels from the live camera frame only; a compressed file never reaches the scorer.
// That is the control, and it is locked here: found while writing this test, a heavily compressed copy (8×8 blocks,
// colour rounded per block) of the same clean face moves "uneven tone" and "redness" by more than 30 points when it is
// handed straight to the scorer. If a file upload is ever added to the face scan, this check fails until a compression
// check exists.
const uiSrc = fs.readFileSync(new URL('../js/skincheck-ui.js', import.meta.url), 'utf8');
ok('compression: the face scan has no file-upload path, and a saved scan records the camera as its source', !/type="file"|\.files\b|FileReader/.test(uiSrc) && savedGood.source === 'camera');
// Brightness-only compression (each 8×8 block keeps its mean and a coarsely rounded remainder, the same on all channels).
const compress = (im, step = 10) => { const { data, width: w, height: h } = im, out = new Uint8ClampedArray(data); const g = i => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; for (let by = 0; by < h; by += 8) for (let bx = 0; bx < w; bx += 8) { let s = 0, k = 0; for (let y = by; y < Math.min(h, by + 8); y++) for (let x = bx; x < Math.min(w, bx + 8); x++) { s += g((y * w + x) * 4); k++; } const m = s / k; for (let y = by; y < Math.min(h, by + 8); y++) for (let x = bx; x < Math.min(w, bx + 8); x++) { const i = (y * w + x) * 4, d = Math.round((g(i) - m) / step) * step - (g(i) - m); for (let c = 0; c < 3; c++) out[i + c] = data[i + c] + d; } } return { data: out, width: w, height: h }; };
for (const sd of [1.5, 3, 6]) {
  const src = faceImage({ noise: sd }), a = K.analyseFace(src, lm), b = K.analyseFace(compress(src), lm);
  const t = K.trend([{ id: 'a', at: NOW - DAY, zones: a.zones, light: a.light, lightOk: true }, { id: 'b', at: NOW, zones: b.zones, light: b.light, lightOk: true }]);
  ok(`brightness compression of the same picture (SD ${sd}): no sign reads "more visible", and no dots appear`, !(t?.rows || []).some(r => r.word === 'more visible') && (K.faceCounts(b.zones).pores ?? 0) === 0, { rows: (t?.rows || []).filter(r => r.word !== 'about the same'), pores: K.faceCounts(b.zones).pores });
}
const dim = raw({ noise: 1, skin: [120, 90, 78] }, NOW, 'b');
ok('exposure: a much dimmer picture of the same face is not compared (different light), with a note', K.trend([before, dim]).prev === null && /different light/.test(K.trend([before, dim]).note) && !CMP.comparable(CMP.fromFace(before), CMP.fromFace(dim)).ok);
const face = (x = {}) => CMP.fromFace({ ...savedGood, ...x });
ok('camera: front against back camera, or two phones, blocks the comparison with the reason', CMP.comparable(face({ lens: 'front' }), face({ lens: 'back' })).reasons.includes(CMP.REASONS.lens) && CMP.comparable(face({ device: 'a' }), face({ device: 'b' })).reasons.includes(CMP.REASONS.device));
ok('camera control: same camera and phone compare', CMP.comparable(face({ lens: 'back', device: 'a' }), face({ lens: 'back', device: 'a' })).ok);
const TONES = [[240, 215, 200], [224, 180, 160], [200, 150, 130], [160, 115, 95], [120, 82, 64], [90, 60, 45]];
for (const skin of TONES) {
  const a = run({ skin, noise: 1.5 }), b = run({ skin, noise: 6 });
  if (K.lightCheck(a.light).ok) ok(`skin tone ${skin.join(',')}: readable at the assumed camera noise (not refused for being darker)`, a.grainLevel === 'ok' && (K.tooDimFor(a.light.L).includes('texture') ? a.zones.forehead.scores.texture === null && a.zones.forehead.scores.spots !== null : a.zones.forehead.scores.texture !== null && a.zones.forehead.scores.texture < 25), [a.grain, a.light.L, a.zones.forehead.scores]); // 27 Dec 2026: deliberate change. Texture read too high on deeper skin, so below READ_L it is left out, not scored; the spots are still read.
  ok(`skin tone ${skin.join(',')}: SD 6 is never read as texture or dots`, b.zones.forehead.scores.texture === null && b.zones.forehead.counts.pores === null && b.grainLevel !== 'ok', [b.grain, b.grainLevel]);
}
ok('skin tone: at least five of the six tones pass the light check, so the tone cases above are not empty', TONES.filter(skin => K.lightCheck(run({ skin, noise: 1.5 }).light).ok).length >= 5);

/* ---------- 7. Scalp photos: already steady under the same noise (control), and words only ---------- */
function hairPhoto({ w = 360, h = 360, part = 0.12, strands = 2400, noise = 0 } = {}) {
  const d = new Uint8ClampedArray(w * h * 4); let s = 7; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  for (let i = 0; i < w * h; i++) { d[i * 4] = 205; d[i * 4 + 1] = 160; d[i * 4 + 2] = 140; d[i * 4 + 3] = 255; }
  const cx = w / 2, half = part * w / 2;
  for (let k = 0; k < strands; k++) { const y = Math.floor(r() * h), side = r() < 0.5 ? -1 : 1, x0 = side < 0 ? cx - half : cx + half, len = 20 + r() * 60, tilt = (r() - 0.5) * 0.4; for (let t = 0; t < len; t++) { const x = Math.round(x0 + side * t), yy = Math.round(y + tilt * t); if (x < 0 || x >= w || yy < 0 || yy >= h) break; const i = (yy * w + x) * 4; d[i] = 30; d[i + 1] = 22; d[i + 2] = 18; } }
  let g = 99; const u = () => ((g = (g * 1664525 + 1013904223) >>> 0) / 2 ** 32), gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-9)) * Math.cos(2 * Math.PI * u());
  if (noise) for (let i = 0; i < d.length; i += 4) { const e = gauss() * noise; for (let c = 0; c < 3; c++) d[i + c] = d[i + c] + e; }
  return { data: d, w, h };
}
const scalp0 = hairPhoto(), est0 = SCALP.estimate(scalp0.data, 360, 360, 'parting', 'darker'), skin0 = SCALP.scalpSkin(scalp0.data, 360, 360, 'parting', 'darker');
for (const sd of SDS.slice(1)) {
  const p = hairPhoto({ noise: sd }), e = SCALP.estimate(p.data, 360, 360, 'parting', 'darker'), k = SCALP.scalpSkin(p.data, 360, 360, 'parting', 'darker');
  const ch = SCALP.change({ measures: est0 }, { measures: e }), sc = SCALP.skinChange({ skin: skin0 }, { skin: k });
  ok(`scalp photo, SD ${sd}: estimates and specks read "about the same" as the clean photo`, ch.every(c => c.dir === 'same') && sc.every(c => c.dir === 'same') && k.flakes === 0, [e, k]);
}
const allText = [JSON.stringify(K.GRAIN_TEXT), JSON.stringify(SCALP.WHY), JSON.stringify(SCALP.SKIN_WHY), SCALP.ESTIMATE_NOTE, SCALP.SPECKS_TEXT, SCALP.SPECKS_LIMIT, JSON.stringify(S.LIMITS), S.SCAN_LIMIT].join(' ');
ok('no follicle count, measured skin layer, diagnosis or therapy wording in the scan texts', !/follicle|epidermis|dermis|hairs? per|density of|diagnos|treat|cure|accurate|validated/i.test(allText));
ok('the scan texts say what a photo cannot tell', /cannot say what a spot is/.test(S.SCAN_LIMIT) && /cannot tell dandruff/.test(SCALP.SPECKS_LIMIT) && /not a medical reading/.test(SCALP.ESTIMATE_NOTE));

/* ---------- 8. Kept: pregnancy product restrictions, and the hair-loss referral prompts ---------- */
for (const preg of ['pregnant', 'trying', 'breastfeeding']) {
  const r = R.buildRoutine({ type: 'combination', sensitive: 'no', concerns: ['breakouts', 'pigment', 'lines', 'pores', 'oil'], preg, rx: ['none'] }, { now: NOW }), steps = JSON.stringify([r.am, r.pm]);
  ok(`${preg}: no retinoid and no leave-on salicylic acid step in the routine`, !/retino|retinal/i.test(steps) && r.nights.retinoid === 0 && ![...r.am, ...r.pm].some(s => s.id === 'bha' || s.id === 'retinoid'), steps.slice(0, 300));
}
const notPreg = R.buildRoutine({ type: 'combination', sensitive: 'no', concerns: ['lines'], preg: 'no', rx: ['none'] }, { now: NOW });
ok('control: not pregnant, lines as a concern: the retinoid step is offered', /retino/i.test(JSON.stringify(notPreg.pm)) && notPreg.nights.retinoid > 0);
ok('control: not pregnant, oil and pores as concerns: the salicylic acid step is offered', R.buildRoutine({ type: 'oily', sensitive: 'no', concerns: ['oil', 'pores'], preg: 'no', rx: ['none'] }, { now: NOW }).pm.some(s => s.id === 'bha'));
ok('pregnancy and a grainy picture together: still no retinoid or salicylic offer', (() => { const a = R.nextAdjustment(noisyChecks, { type: 'oily', sensitive: 'no', concerns: [], preg: 'pregnant', rx: ['none'] }, {}, NOW); return a.add == null && a.offer == null; })());
ok('patchy hair loss still prompts a doctor', HA.redFlags({ other: ['patches'] }).join() === 'patches' && /Bald patches/.test(HA.DOCTOR_LINES.patches));
ok('sudden hair loss still prompts a doctor', HA.redFlags({ other: ['sudden'] }).join() === 'sudden' && /suddenly/.test(HA.DOCTOR_LINES.sudden));
ok('control: no hair red flag answered, none raised', HA.redFlags({}).length === 0 && HA.redFlags({ other: [] }).length === 0);

console.log(`tw-skin: all ${n} pass`);
