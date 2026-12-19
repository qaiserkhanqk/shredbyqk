// Scalp scanner (js/scalp.js): sharpness and light checks, the two photo estimates on synthetic pictures, comparison
// rules, picking the 3-month photo, red-flag mapping, the flag being OFF by default, and wording rules.
import fs from 'node:fs';
import * as SC from '../js/scalp.js';
import { DOCTOR_LINES } from '../js/hair.js';
import { PROTO_FLAGS, readProtoFlags } from '../js/proto-flags.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

/* Synthetic photos: scalp-coloured ground, dark hair strands, an optional centre parting of a known width. */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
export function hairPhoto({ w = 240, h = 240, part = 0, strands = 900, hair = [30, 22, 18], scalp = [205, 160, 140], gain = 1, seed = 7, cast = [1, 1, 1] } = {}) {
  const d = new Uint8ClampedArray(w * h * 4), r = rng(seed);
  for (let i = 0; i < w * h; i++) { d[i * 4] = scalp[0]; d[i * 4 + 1] = scalp[1]; d[i * 4 + 2] = scalp[2]; d[i * 4 + 3] = 255; }
  const cx = w / 2, half = part * w / 2;
  for (let k = 0; k < strands; k++) { // strands run left-right away from the parting, each 1 px wide
    const y = Math.floor(r() * h), side = r() < 0.5 ? -1 : 1, x0 = side < 0 ? cx - half : cx + half, len = 20 + r() * 60, tilt = (r() - 0.5) * 0.4;
    for (let t = 0; t < len; t++) { const x = Math.round(x0 + side * t), yy = Math.round(y + tilt * t); if (x < 0 || x >= w || yy < 0 || yy >= h) break; const i = (yy * w + x) * 4; d[i] = hair[0]; d[i + 1] = hair[1]; d[i + 2] = hair[2]; }
  }
  for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, d[i + c] * gain * cast[c]);
  return { data: d, w, h };
}
function blur({ data, w, h }, rad = 3) {
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
    let s = 0, n = 0; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; s += data[(yy * w + xx) * 4 + c]; n++; }
    out[(y * w + x) * 4 + c] = s / n;
  }
  return { data: out, w, h };
}

/* ---------- Flag ---------- */
ok('flag exists', !!PROTO_FLAGS.scalpScanner);
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
ok('flag ON by default', PROTO_FLAGS.scalpScanner.default === true && readProtoFlags({ getItem: () => null }).scalpScanner === true);

/* ---------- Views ---------- */
ok('five standard views', SC.VIEWS.map(v => v.id).join() === 'crown,parting,front,templeL,templeR');
ok('only crown and parting have numbers', SC.VIEWS.filter(v => v.measure.length).map(v => v.id).join() === 'crown,parting');
ok('every view has how-to steps', SC.VIEWS.every(v => v.how.length >= 2));

/* ---------- Sharpness ---------- */
const sharpP = hairPhoto({ part: 0.12 }), blurP = blur(sharpP, 3);
const sS = SC.sharpness(SC.toGrey(sharpP.data, 240, 240), 240, 240), sB = SC.sharpness(SC.toGrey(blurP.data, 240, 240), 240, 240);
ok('sharp photo passes the focus check', sS >= SC.CUT.sharpMin, sS);
ok('blurred photo fails the focus check', sB < SC.CUT.sharpMin, sB);
// Fairness: the same sharp photo, dimmer (half the light) or with black hair on a deep scalp, still counts as sharp.
const dimP = hairPhoto({ part: 0.12, gain: 0.5 }), deepP = hairPhoto({ part: 0.12, hair: [12, 10, 9], scalp: [96, 66, 52] });
ok('dim but sharp photo is not called blurred', SC.sharpness(SC.toGrey(dimP.data, 240, 240), 240, 240) >= SC.CUT.sharpMin);
ok('deep scalp with black hair is not called blurred', SC.sharpness(SC.toGrey(deepP.data, 240, 240), 240, 240) >= SC.CUT.sharpMin);
ok('flat picture has zero sharpness', SC.sharpness(new Float32Array(100).fill(128), 10, 10) === 0);

/* ---------- Quality ---------- */
const q1 = SC.quality(sharpP.data, 240, 240);
ok('good photo is ok', q1.ok && !q1.issues.length, q1.issues);
ok('blurred photo is stopped with a reason', !SC.quality(blurP.data, 240, 240).ok && SC.quality(blurP.data, 240, 240).issues.some(i => i.id === 'blur'));
const dark = hairPhoto({ part: 0.12, gain: 0.15 });
ok('very dark photo is stopped', SC.quality(dark.data, 240, 240).issues.some(i => i.id === 'dark'));
const glare = hairPhoto({ part: 0.12, gain: 4 });
ok('washed-out photo is stopped', SC.quality(glare.data, 240, 240).issues.some(i => i.id === 'bright' || i.id === 'blur'));
const first = SC.record({ id: 'a', view: 'parting', q: q1, measures: {} });
const dimmer = SC.quality(hairPhoto({ part: 0.12, gain: 0.6 }).data, 240, 240, first);
ok('different light warns but does not stop', dimmer.ok && dimmer.issues.some(i => i.id === 'different'), dimmer.issues);
const warm = SC.quality(hairPhoto({ part: 0.12, cast: [1, 0.95, 0.7] }).data, 240, 240, first);
ok('different light colour warns', warm.issues.some(i => i.id === 'colour'), warm);

/* ---------- Estimates ---------- */
const narrow = SC.estimate(hairPhoto({ part: 0.08 }).data, 240, 240, 'parting', 'darker');
const wide = SC.estimate(hairPhoto({ part: 0.2 }).data, 240, 240, 'parting', 'darker');
ok('parting width found', narrow.width != null && wide.width != null, { narrow, wide });
ok('wider parting measures wider', wide.width > narrow.width * 1.5, { n: narrow.width, w: wide.width });
ok('wider parting shows more scalp', wide.share > narrow.share, { n: narrow.share, w: wide.share });
ok('parting width near the drawn width (16% of picture = 32% of box)', Math.abs(SC.estimate(hairPhoto({ part: 0.16, strands: 1600 }).data, 240, 240, 'parting').width - 32) <= 6, SC.estimate(hairPhoto({ part: 0.16, strands: 1600 }).data, 240, 240, 'parting'));
ok('same photo dimmer: estimate barely moves (threshold is relative)', Math.abs(SC.estimate(hairPhoto({ part: 0.12, gain: 0.6 }).data, 240, 240, 'parting').share - SC.estimate(hairPhoto({ part: 0.12 }).data, 240, 240, 'parting').share) <= 1);
const deepE = SC.estimate(deepP.data, 240, 240, 'parting', 'darker');
ok('deep scalp with black hair still measured', deepE.share != null && deepE.width != null, deepE);
const light = SC.estimate(hairPhoto({ part: 0.12, hair: [235, 225, 200], scalp: [120, 90, 75] }).data, 240, 240, 'parting', 'lighter');
ok('light hair on a darker scalp measured when the person says so', light.share != null && light.width != null, light);
ok('"looks alike" gives no number', SC.estimate(sharpP.data, 240, 240, 'parting', 'same').share == null && SC.estimate(sharpP.data, 240, 240, 'parting', 'same').why === 'tone');
const grey = hairPhoto({ part: 0.12, hair: [180, 170, 165], scalp: [200, 160, 145] });
ok('low contrast gives no number, with a reason', SC.estimate(grey.data, 240, 240, 'parting').share == null && SC.estimate(grey.data, 240, 240, 'parting').why === 'contrast');
ok('hairline views give no number', SC.estimate(sharpP.data, 240, 240, 'front').share == null && SC.estimate(sharpP.data, 240, 240, 'templeL').why === 'none');
ok('crown gives share only', (e => e.share != null && e.width == null)(SC.estimate(hairPhoto({ part: 0 }).data, 240, 240, 'crown')));
ok('every reason has words', ['none', 'tone', 'contrast', 'noParting'].every(k => SC.WHY[k]));
ok('otsu splits two groups', (o => o.t >= 40 && o.t < 210 && o.sep > 0.9)(SC.otsu([...Array(50).fill(40), ...Array(50).fill(210)])));

/* ---------- Comparing ---------- */
const DAY = 864e5, base = Date.UTC(2026, 0, 1);
const mk = (id, days, extra = {}) => ({ id, at: base + days * DAY, view: 'parting', light: { mean: 120 }, cast: 1.3, wash: 2, partSide: 'centre', measures: { share: 20, width: 10 }, ...extra });
ok('matching scans compare', SC.comparable(mk('a', 0), mk('b', 90)).ok);
ok('different views do not', !SC.comparable(mk('a', 0), mk('b', 90, { view: 'crown' })).ok);
ok('different light does not', SC.comparable(mk('a', 0), mk('b', 90, { light: { mean: 170 } })).reasons.some(r => /light/.test(r)));
ok('wash days 2 vs 5 do not', SC.comparable(mk('a', 0), mk('b', 90, { wash: 5 })).reasons.some(r => /wash/.test(r)));
ok('small change reads "about the same"', SC.change(mk('a', 0), mk('b', 90, { measures: { share: 23, width: 11 } })).every(c => c.dir === 'same'));
const ch = SC.change(mk('a', 0), mk('b', 90, { measures: { share: 31, width: 14 } }));
ok('bigger change reads more / wider', ch.find(c => c.id === 'share').dir === 'more' && ch.find(c => c.id === 'width').dir === 'wider', ch);
ok('no numbers, no change lines', SC.change(mk('a', 0, { measures: { share: null, width: null } }), mk('b', 90)).length === 0);

/* ---------- Picking ---------- */
const scans = [mk('a', 0), mk('b', 30), mk('c', 62), mk('d', 95), mk('e', 152), { ...mk('x', 150), view: 'crown' }];
ok('3-month comparison picks the photo nearest 3 months before the latest', SC.pastFor(scans, 'parting').id === 'c', SC.pastFor(scans, 'parting'));
ok('first and latest of a view', SC.firstOf(scans, 'parting').id === 'a' && SC.latestOf(scans, 'parting').id === 'e');
ok('one scan: nothing to compare', SC.pastFor(scans, 'crown') === null);
ok('due after 28 days', SC.due(scans, 'crown', base + 179 * DAY) && !SC.due(scans, 'crown', base + 170 * DAY));

/* ---------- Red flags and records ---------- */
ok('red flags map to the hair doctor lines', SC.flagLines(['patches', 'scalpSore']).map(f => f.text).join('|') === [DOCTOR_LINES.patches, DOCTOR_LINES.scalpSore].join('|'));
ok('every flag question has a doctor line', SC.FLAG_QS.every(f => DOCTOR_LINES[f.id]));
const rec = SC.record({ id: 'r1', at: 5, view: 'crown', q: q1, measures: { share: 12.3 }, wash: '3', ratings: { flakes: true } });
ok('record keeps light, sharpness, estimate and wash day, never the picture', rec.light.mean > 0 && rec.sharp > 0 && rec.measures.share === 12.3 && rec.wash === 3 && !('data' in rec) && !('blob' in rec));
ok('record: blank wash day is unknown', SC.record({ id: 'r', view: 'crown', wash: '' }).wash === null);

/* ---------- Wording ---------- */
const src = fs.readFileSync(new URL('../js/scalp.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../js/scalp-ui.js', import.meta.url), 'utf8');
const strings = src.match(/'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g).join(' ');
ok('no banned claim words in the scanner', !/\b(diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|accurate|accuracy|validated)\b/i.test(strings), strings.match(/\b(diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|accurate|accuracy|validated)\b/ig));
ok('no condition names on screen', !/alopecia|androgen|telogen|effluvium|areata|psoriasis|dermatitis|seborrh/i.test(strings));
ok('estimates labelled as photo estimates, not a medical reading', /photo estimates? for your own tracking/i.test(SC.ESTIMATE_NOTE) && /not a medical reading/.test(SC.ESTIMATE_NOTE));
ok('every cut-off is listed in the evidence file', (doc => Object.keys(SC.CUT).every(k => doc.includes(k)))(fs.readFileSync(new URL('../docs/research/scalp-scanner-evidence-2026-12-17.md', import.meta.url), 'utf8')));

/* Shorter process (18 Dec 2026): focus areas, due photos, the automatic photo's checks. */
{ const D = 864e5, now = Date.UTC(2026, 11, 18), at = (view, days) => ({ id: view + days, view, at: now - days * D });
  ok('first time: all five views are due', SC.plan([], 'top', now).views.length === 5 && SC.plan([], 'top', now).full);
  const done = SC.VIEWS.map(v => at(v.id, 30));
  ok('thinning on top: a month later only crown and parting are due', JSON.stringify(SC.plan(done, 'top', now).views) === '["crown","parting"]', SC.plan(done, 'top', now).views);
  ok('hairline: a month later only front and temples are due', JSON.stringify(SC.plan(done, 'front', now).views) === '["front","templeL","templeR"]');
  ok('both or not sure: all five monthly, as before', SC.plan(done, 'both', now).views.length === 5 && SC.plan(done, undefined, now).views.length === 5);
  ok('views outside the focus come back every 3 months', SC.plan(SC.VIEWS.map(v => at(v.id, 95)), 'top', now).views.length === 5);
  ok('nothing due right after a full set', SC.plan(SC.VIEWS.map(v => at(v.id, 2)), 'top', now).views.length === 0);
  const a = hairPhoto({ seed: 3 }), b = hairPhoto({ seed: 3 }), shifted = hairPhoto({ seed: 3, part: 0.3 });
  const T = p => SC.thumb(p.data, p.w, p.h), ta = T(a), tb = T(b), ts = T(shifted), dark = T(hairPhoto({ seed: 3, gain: 0.6 }));
  ok('still phone: no picture change', SC.motion(ta, tb) === 0 && SC.motion(ta, null) === Infinity);
  ok('moved phone: picture change seen', SC.motion(ta, dark) > SC.CUT.stillMax, SC.motion(ta, dark));
  ok('same framing lines up; a different one less so', SC.alignment(ta, tb) > 0.99 && SC.alignment(ts, ta) < SC.alignment(tb, ta), [SC.alignment(ts, ta)]);
  ok('no earlier photo: nothing to line up with', SC.alignment(ta, null) === 1);
  const good = { ok: true, issues: [] }, blur = { ok: false, issues: [{ id: 'blur', text: 'Blurred.' }] };
  ok('automatic photo only when sharp, lit, still and lined up', SC.readiness(good, 1, 0.9).ready && !SC.readiness(blur, 1, 0.9).ready && !SC.readiness(good, 20, 0.9).ready && !SC.readiness(good, 1, 0.2).ready);
  ok('it says what is missing', /still/i.test(SC.readiness(good, 20, 0.9).why) && /line up/i.test(SC.readiness(good, 1, 0.2).why) && SC.readiness(blur, 1, 1).why === 'Blurred.'); }

console.log(`scalp: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
