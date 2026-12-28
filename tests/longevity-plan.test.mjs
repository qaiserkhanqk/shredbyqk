// Shared Longevity plan layout (js/longevity-plan.js) and the scalp plan/readings (js/scalp.js).
import assert from 'node:assert/strict';
import * as LP from '../js/longevity-plan.js';
import * as SC from '../js/scalp.js';
import * as C from '../js/skincare.js';
import * as HP from '../js/heartplan.js';
import * as G from '../js/gut.js';
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  ', name); };

ok('tidy keeps valid cards, drops duplicates and bad ones', () => {
  const t = LP.tidy({ care: [{ id: 'a', title: 'A', text: 'x.', level: 'moderate', source: 's' }, { id: 'a', title: 'A2', text: 'y.', level: 'moderate', source: 's' }, { id: 'b', title: 'B', text: 'z.', level: 'nope', source: 's' }], food: [], doctor: ['d', 'd'] });
  assert.equal(t.care.length, 1); assert.deepEqual(t.doctor, ['d']); assert.equal(LP.count(t), 1);
});
ok('planHTML shows parts in order, skips empty ones, doctor last', () => {
  const h = LP.planHTML({ moves: [{ id: 'm', title: 'M', text: 'm.', level: 'limited', source: 's' }], care: [{ id: 'c', title: 'C', text: 'c.', level: 'strong', source: 's' }], doctor: ['Go'] });
  assert.ok(h.indexOf('data-lppart="care"') < h.indexOf('data-lppart="moves"'));
  assert.ok(!h.includes('data-lppart="food"')); assert.ok(h.indexOf('data-lppart="doctor"') > h.indexOf('data-lppart="moves"'));
});
ok('resultHTML leaves out empty readings and returns nothing with none', () => {
  assert.equal(LP.resultHTML([{ id: 'x', label: 'X', value: null }]), '');
  assert.ok(LP.resultHTML([{ id: 'x', label: 'X', value: 3, unit: '%' }]).includes('data-lpres="x"'));
});

// Synthetic scalp: a parting photo, dark hair with a light scalp band, a few white specks and one big highlight.
function scalpPhoto({ specks = 0, shine = false, red = 0 } = {}) {
  const w = 240, h = 320, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, sc = Math.abs(x - 120) < 30;
    const v = sc ? [196 + red, 160 - red / 2, 140 - red / 2] : [40, 30, 25];
    d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255;
  }
  const dot = (cx, cy, r, c) => { for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = c; } };
  for (let k = 0; k < specks; k++) dot(105 + (k % 4) * 9, 110 + Math.floor(k / 4) * 9, 1, 250);
  if (shine) dot(120, 200, 6, 253);
  return { d, w, h };
}
ok('scalpSkin counts specks as flakes and a big highlight as shine', () => {
  const a = scalpPhoto(), b = scalpPhoto({ specks: 12, shine: true });
  const ra = SC.scalpSkin(a.d, a.w, a.h, 'parting', 'darker'), rb = SC.scalpSkin(b.d, b.w, b.h, 'parting', 'darker');
  assert.equal(ra.why, null); assert.equal(ra.flakes, 0); assert.equal(ra.shine, 0);
  assert.ok(rb.flakes > ra.flakes, `flakes ${rb.flakes}`); assert.ok(rb.shine > 0, `shine ${rb.shine}`);
});
ok('scalpSkin ignores light glinting off hair strands (real-photo guard)', () => {
  const w = 240, h = 320, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, sc = Math.abs(x - 120) < 30, v = sc ? [196, 160, 140] : [40, 30, 25]; d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255; }
  // short bright glints sitting inside the dark hair, either side of the parting
  for (let k = 0; k < 20; k++) { const x0 = 72 + (k % 5) * 4, y0 = 90 + Math.floor(k / 5) * 30; for (let x = x0; x < x0 + 3; x++) { const i = (y0 * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = 245; } }
  const r = SC.scalpSkin(d, w, h, 'parting', 'darker'); assert.equal(r.flakes, 0); assert.equal(r.shine, 0);
});
ok('framing: bedding or a shirt in the box is not read as scalp (QK real photo, 18 Dec 2026)', () => {
  const pic = (bg, headR) => { const w = 240, h = 320, d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, inHead = Math.hypot(x - 100, y - 170) < headR, v = inHead ? [38, 30, 26] : bg; d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255; }
    return d; };
  const sheets = pic([232, 222, 200], 60); // warm-lit white sheets around a head that does not fill the box
  assert.equal(SC.framing(sheets, 240, 320).ok, false);
  assert.equal(SC.estimate(sheets, 240, 320, 'crown', 'darker').why, 'framing');
  assert.equal(SC.scalpSkin(sheets, 240, 320, 'crown', 'darker').why, 'framing');
  assert.ok(SC.quality(sheets, 240, 320, null, { view: 'crown' }).issues.some(i => i.id === 'framing'));
  const r = SC.readout('crown', SC.estimate(sheets, 240, 320, 'crown'), SC.scalpSkin(sheets, 240, 320, 'crown'));
  assert.equal(r.lines[0].word, 'Retake closer'); assert.ok(/could not be read/.test(r.summary));
  // a bald crown: scalp skin reaches the picture's edge, and is still read as scalp
  assert.equal(SC.framing(pic([205, 160, 135], 60), 240, 320).ok, true);
  // a close-up: hair fills the box
  assert.equal(SC.framing(pic([232, 222, 200], 200), 240, 320).ok, true);
  // arm's length: the box is fine but half the picture is room and bedding, so flakes and shine are not read
  const far = pic([232, 222, 200], 105);
  assert.equal(SC.framing(far, 240, 320).ok, true); assert.equal(SC.scalpSkin(far, 240, 320, 'crown', 'darker').why, 'far');
  const rf = SC.readout('crown', { share: 3 }, { why: 'far' });
  assert.ok(rf.lines.some(l => l.id === 'far')); assert.ok(!/nothing stands out/.test(rf.summary)); assert.ok(/close-up/.test(rf.summary));
  // hairline views never measure, so no framing stop there
  assert.ok(!SC.quality(sheets, 240, 320, null, { view: 'front' }).issues.some(i => i.id === 'framing'));
});
ok('readout: plain words, never a condition; nothing found says so', () => {
  const r = SC.readout('parting', { share: 20, width: 5 }, { flakes: 4, shine: 7, red: 10, why: null }, { itch: true }, { losing: true });
  // 19 Dec 2026 (QK final brief §5): specks are "light specks … visible" and the summary no longer calls a photo
  // speck "flaking" (it may be lint, residue or glare). Deliberate wording change; the banned-words check below stays.
  assert.equal(r.lines.find(l => l.id === 'flakes').word, 'Many visible'); assert.equal(r.lines.find(l => l.id === 'shine').word, 'A lot of shine');
  assert.ok(/light specks \(check in daylight\), an oily scalp and an itchy scalp/.test(r.summary)); assert.ok(/falling out/.test(r.summary));
  assert.ok(!/flaking/.test(r.summary));
  assert.ok(/nothing stands out/.test(SC.readout('crown', { share: 30 }, { flakes: 0, shine: 0, red: 9, why: null }).summary));
  assert.equal(SC.readout('front', null, null).lines[0].word, 'Compared by eye on this view');
  for (const bad of ['dandruff', 'seborrh', 'psoria', 'alopecia', 'diagnos']) assert.ok(!JSON.stringify(r).toLowerCase().includes(bad), bad);
});
ok('startWith picks what the photo and answers raised first', () => {
  const p = SC.scalpPlan({ ratings: {}, skin: { flakes: 4, shine: 7 } }, { concerns: ['shedding'] }, { hasDish: () => true });
  assert.deepEqual(SC.startWith(p).map(c => c.id), ['photoFlakes', 'photoShine', 'wash']);
});
ok('scalpSkin redness reading rises with a redder scalp', () => {
  const a = scalpPhoto(), b = scalpPhoto({ red: 30 });
  assert.ok(SC.scalpSkin(b.d, b.w, b.h, 'crown').red > SC.scalpSkin(a.d, a.w, a.h, 'crown').red);
});
ok('scalpSkin refuses light hair, hairline views and photos with too little scalp', () => {
  const a = scalpPhoto();
  assert.equal(SC.scalpSkin(a.d, a.w, a.h, 'parting', 'lighter').why, 'skinTone');
  assert.equal(SC.scalpSkin(a.d, a.w, a.h, 'front').why, 'none');
});
ok('record keeps the skin readings; skinChange speaks in photo terms', () => {
  const r1 = SC.record({ id: 'a', view: 'parting', q: null, measures: {}, skin: { flakes: 2, shine: 1, red: 10, why: null } });
  const r2 = SC.record({ id: 'b', view: 'parting', q: null, measures: {}, skin: { flakes: 6, shine: 1.2, red: 10.5, why: null } });
  assert.deepEqual(r1.skin, { flakes: 2, shine: 1, red: 10 });
  const c = SC.skinChange(r1, r2); assert.equal(c.find(x => x.id === 'flakes').dir, 'more'); assert.equal(c.find(x => x.id === 'shine').dir, 'same');
  assert.equal(SC.record({ id: 'c', view: 'front', measures: {}, skin: { why: 'none' } }).skin, null);
});
ok('scalpPlan: shedding brings food, sleep, stress, massage and a medicines-to-doctor line; never a medicine', () => {
  const p = SC.scalpPlan({ ratings: { flakes: true }, skin: { flakes: 5, shine: 6 } }, { concerns: ['shedding'], diet: 'mixed' }, { hasDish: () => true });
  const ids = k => p[k].map(c => c.id);
  assert.ok(ids('moves').includes('massage')); assert.ok(ids('habits').includes('sleep')); assert.ok(ids('food').includes('dishes'));
  assert.ok(ids('care').includes('flakes')); assert.ok(!ids('care').includes('photoFlakes'), 'ticked flakes already cover it');
  assert.ok(ids('care').includes('photoShine'));
  assert.ok(p.doctor.some(d => /medicines for hair loss/.test(d)));
  const words = JSON.stringify(p).toLowerCase();
  for (const bad of ['minoxidil', 'finasteride', 'ketoconazole', 'diagnose', 'treat', 'treatment', 'cure', 'cures', 'accurate', 'validated']) assert.ok(!new RegExp(`\\b${bad}\\b`).test(words), bad);
});
ok('scalpPlan for under-18s: no massage card and no medicines line', () => {
  const p = SC.scalpPlan({ ratings: {} }, { concerns: ['shedding'] }, { minor: true });
  assert.ok(!p.moves.some(c => c.id === 'massage')); assert.ok(!p.doctor.some(d => /medicines/.test(d)));
});
ok('every scalp plan card passes the shared layout check', () => {
  const p = SC.scalpPlan({ ratings: { itch: true, oil: true }, skin: { flakes: 4, shine: 5 } }, { concerns: ['shedding', 'thinning'] }, { hasDish: () => true });
  for (const k of ['care', 'food', 'habits', 'moves']) for (const c of p[k]) assert.ok(LP.ok(c), `${k}/${c.id}`);
});
ok('skinPlan: breakouts and redness bring food, no-pick and training moves; basics always there', () => {
  const p = C.skinPlan({ redness: 70 }, { breakouts: 6 });
  assert.ok(p.food.some(c => c.id === 'sk-lowGL')); assert.ok(p.habits.some(c => c.id === 'sk-noPick')); assert.ok(p.moves.some(c => c.id === 'calmSkin'));
  const base = C.skinPlan();
  assert.deepEqual(base.habits.map(c => c.id).sort(), ['sk-gentle', 'sk-sleep', 'sk-sunDaily']); assert.deepEqual(base.moves.map(c => c.id), ['sweatRinse']);
  for (const k of ['food', 'habits', 'moves']) for (const c of p[k]) assert.ok(LP.ok(c), `${k}/${c.id}`);
  assert.ok(!C.skinPlan({ tone: 80 }, {}, { minor: true }).moves.some(c => c.id === 'faceExercise'));
});
ok('heart: high resting readings bring cardio and breathing; over 100 twice goes to the doctor', () => {
  const t0 = Date.UTC(2026, 11, 1), vit = [88, 92, 101, 104, 90].map((bpm, i) => ({ kind: 'hr', at: t0 + i * 864e5, bpm }));
  const st = HP.heartState(vit, t0 + 6 * 864e5); assert.ok(st.high); assert.ok(st.veryHigh); assert.equal(st.rhr, 90);
  const p = HP.heartPlan(st); assert.ok(p.moves.some(c => c.id === 'cardio')); assert.ok(p.moves.some(c => c.id === 'breathHrv'));
  assert.ok(p.doctor.some(d => /over 100/.test(d)));
  for (const k of ['care', 'food', 'habits', 'moves']) for (const c of p[k]) assert.ok(LP.ok(c), `${k}/${c.id}`);
  const calm = HP.heartPlan(HP.heartState([{ kind: 'hr', at: t0, bpm: 62 }]));
  assert.ok(!calm.doctor.some(d => /over 100/.test(d))); assert.ok(!calm.moves.some(c => c.id === 'breathHrv'));
  assert.ok(!HP.heartPlan({}, { minor: true }).habits.some(c => c.id === 'alcohol'));
  assert.equal(HP.heartTiles(st)[0].value, 90);
});
ok('gut: warning signs stop the plan; condition puts the doctor first; no supplements or elimination', () => {
  const warn = G.warningCheck({ blood: true }), stop = G.gutPlan({}, null, null, { warn });
  assert.equal(LP.count(LP.tidy(stop)), 0); assert.ok(stop.doctor[0].includes('today'));
  const cond = G.gutPlan({ profile: { conditions: ['IBS'] } });
  assert.ok(cond.care.some(c => c.id === 'gutDoctorPlan')); assert.ok(!cond.food.some(c => c.id === 'fermented'));
  const p = G.gutPlan({}); for (const k of ['care', 'food', 'habits', 'moves']) for (const c of p[k]) assert.ok(LP.ok(c), `${k}/${c.id}`);
  const w = JSON.stringify(p).toLowerCase(); assert.ok(!/supplement|probiotic capsule|eliminat/.test(w.replace('before cutting out', '')));
});
console.log(`longevity-plan: ${n} passed, 0 failed`);
