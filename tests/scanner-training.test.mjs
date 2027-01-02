// Faults found by running the scanner and its suggestions over the 31 Dec 2026 picture set. Each block failed before its fix.
// No picture of a person is in this repository: every input here is numbers or a drawn patch.
import * as C from '../js/skincare.js';
globalThis.document ||= { addEventListener() {}, querySelector: () => null }; // the Skin page file listens for pictures that fail to load
const { useAvoidFor } = await import('../js/skin-ui.js');
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + detail : ''}`); };

/* 1. The lists beside a scan keep to the same limits as the routine: nothing strong on top of a prescription, or with a
 *    declared condition or medicine nobody has reviewed. */
const z = s => ({ scores: { tone: 10, redness: 10, shine: 10, texture: 10, spots: 10, breakouts: 0, ...s }, counts: { breakouts: 0, pores: 0 } });
const scan = { at: 1, zones: { forehead: z({ texture: 70 }), cheekL: z({ tone: 60, spots: 70, shine: 60 }), cheekR: z({}), nose: { ...z({}), counts: { pores: 12, breakouts: 0 } }, chin: z({}) } };
const member = (o = {}) => ({ profile: { age: 34, ageBand: '18+', healthFlags: o.flags || [] }, beauty: { skin: { chosen: { type: 'normal', sensitive: false }, routine: { answers: { type: 'normal', sensitive: 'no', concerns: ['lines'], preg: 'no', rx: o.rx || ['none'] } } } } });
const uses = S => useAvoidFor(S, scan, null).use.join(' | '), STRONG = /retinol|vitamin c|salicylic/i;
// 1 Jan 2027, deliberate change: dark spots and uneven tone are not shown to anyone (js/skinheld.js), so a scan can no longer bring up vitamin C. The limit on it is checked on the list-maker itself, just below.
check('no prescription, nothing declared: the list still offers retinol and salicylic acid', /retinol/i.test(uses(member())) && /salicylic/i.test(uses(member())), uses(member()));
{ const list = o => C.recommend({ type: 'normal', concerns: { spots: 'x', tone: 'x' }, ...o }).ingredients.map(i => i.id);
  check('dark marks: vitamin C is offered, but never with a skin prescription or a declared condition', list({}).includes('vitaminC') && !list({ rx: ['cream'] }).includes('vitaminC') && !list({ held: new Set(['vitc']) }).includes('vitaminC'), list({ held: new Set(['vitc']) })); }
for (const rx of ['retinoid', 'cream', 'tablets']) check(`a skin prescription (${rx}): no retinol, vitamin C or salicylic acid in Use`, !STRONG.test(uses(member({ rx: [rx] }))), uses(member({ rx: [rx] })));
check('a declared condition: no retinol, vitamin C or salicylic acid in Use', !STRONG.test(uses(member({ flags: ['thyroid'] }))), uses(member({ flags: ['thyroid'] })));
check('sunscreen, cleanser and niacinamide stay for everyone', [member({ rx: ['cream'] }), member({ flags: ['thyroid'] })].every(S => /Sunscreen/.test(uses(S)) && /Niacinamide/.test(uses(S))));
{ const r = C.recommend({ type: 'normal', concerns: { texture: 'x', tone: 'x' }, rx: ['retinoid'] }), h = C.recommend({ type: 'normal', concerns: { texture: 'x', tone: 'x' }, held: new Set(['retinoid', 'vitc', 'bha', 'aha']) });
  check('it says why, once', r.notes.filter(n => /prescri/i.test(n)).length === 1 && h.notes.filter(n => /pharmacist or dermatologist can advise on whether these suit you/.test(n)).length === 1, JSON.stringify([r.notes, h.notes]));
  check('nothing left out: nothing said', !C.recommend({ type: 'normal', concerns: { redness: 'x' }, rx: ['cream'] }).notes.some(n => /prescri/i.test(n))); }

/* 2. "SPF 30 or higher" is the rule for everyone (skin.spf), so the sunscreen put first must say its SPF whenever one that suits does. */
{ const fs = await import('node:fs'), P = await import('../js/skinproducts.js'), L = P.decode(JSON.parse(fs.readFileSync(new URL('../data/skin-products.json', import.meta.url)))), step = { id: 'spf', slot: 'spf', guide: 'spf' }, bad = [], tint = [];
  for (const type of ['oily', 'dry', 'combination', 'normal']) for (const sensitive of [false, true]) for (const c of [[], ['pigment'], ['redness'], ['breakouts'], ['lines']]) for (const pregnant of [false, true]) {
    const w = { type, sensitive, pregnant, concerns: new Set(c) }, l = P.forStep(step, w, L, 400), n = P.spfOf(l[0] || { name: '' });
    if (!(n >= 30) && c[0] !== 'pigment') bad.push(`${type} ${sensitive} ${c} ${pregnant}: ${l[0]?.brand} ${l[0]?.name}`);
    if (c[0] === 'pigment' && !/tint|iron oxide|ci ?7749/i.test(`${l[0]?.name} ${P.checkText(l[0] || {})}`)) tint.push(`${type} ${sensitive} ${pregnant}: ${l[0]?.name}`); }
  check('the first sunscreen states SPF 30 or more, for every skin (dark marks: the tint decides)', !bad.length, `${bad.length}: ${bad.slice(0, 14).join('; ')}`);
  check('for dark marks it is still a tinted one', !tint.length, `${tint.length}: ${tint.slice(0, 3).join('; ')}`);
  check('the number is read however the pack writes it', [['Sun Serum SPF 50+', 50], ['Gel Cream 30 SPF', 30], ['Intense Protect 50+', 50], ['Age 0880', 0], ['Sun 40 Everyday', 0]].every(([name, v]) => P.spfOf({ name }) === v)); }

/* 3. Dark spots on a scan: the sunscreen card says tinted, as the routine does (rule skin.tinted). */
{ const spf = c => C.recommend({ type: 'normal', concerns: c }).routine.find(x => x.id === 'spf').body;
  check('dark spots or uneven tone: the sunscreen card mentions a tinted one', /tinted/i.test(spf({ spots: 'x' })) && /tinted/i.test(spf({ tone: 'x' })));
  check('nothing about tint when there are none', !/tinted/i.test(spf({ redness: 'x' }))); }

/* 4. The scalp routine: a sore scalp is for a doctor, not for massage or a new shampoo, wherever it was ticked; food fits the diet. */
{ const SC = await import('../js/scalp.js'), H = await import('../js/hair.js'), ids = pl => ['care', 'food', 'habits', 'moves'].flatMap(k => pl[k]).map(c => c.id), base = { type: 'straight', scalp: 'normal', concerns: ['flaking'], diet: 'mixed' }, vit = diet => H.plan({ ...base, diet, concerns: ['shedding'] }).find(c => c.id === 'vitD').text;
  const said = SC.scalpPlan(null, { ...base, other: ['scalpSore'] }), atScan = SC.scalpPlan(null, base, { flags: ['scalpSore'] }), well = SC.scalpPlan(null, base);
  check('a sore scalp in the hair answers: no massage, and the doctor line is there', !ids(said).includes('massage') && said.doctor.some(x => /Scalp pain/.test(x)));
  check('a sore scalp ticked at the scan: no massage and no shampoo first', !ids(atScan).includes('massage') && !ids(atScan).includes('flakes') && atScan.doctor.some(x => /Scalp pain/.test(x)), ids(atScan).join());
  check('a comfortable scalp keeps both', ids(well).includes('massage') && ids(well).includes('flakes'));
  check('vitamin D food: no fish or eggs for a vegan, no fish for a vegetarian, as before for everyone else', !/fish|egg/i.test(vit('vegan')) && /fortified/i.test(vit('vegan')) && !/fish/i.test(vit('veg')) && /egg/i.test(vit('veg')) && /Oily fish, eggs/.test(vit('mixed')), vit('vegan')); }

/* 6. A tinted sunscreen the member said yes to stays the choice, also after a later scan shows less. */
{ const R = await import('../js/skinroutine.js'), a = { type: 'oily', concerns: [] }, yes = [{ id: 'adj123', rule: 'pigment', undone: false }], no = [{ id: 'adj123', rule: 'pigment', undone: true }];
  check('accepted: the product choice still knows about dark marks', R.concernSet?.(a, { adjust: yes })?.has('pigment'));
  check('undone or never offered: it does not', R.concernSet && !R.concernSet(a, { adjust: no }).has('pigment') && !R.concernSet(a, {}).has('pigment'));
  check('what they ticked is kept', R.concernSet?.({ ...a, concerns: ['redness'] }, { adjust: yes })?.has('redness')); }

/* 9. "Retinol on fewer nights" stays true while the redness lasts (found in the 90-day run: every night again from week 10). */
{ const R = await import('../js/skinroutine.js'), D = 864e5, now = 1e12, ans = { type: 'oily', sensitive: 'no', concerns: ['breakouts'], rx: ['none'], preg: 'no' };
  const at = (day, adjust) => R.buildRoutine(ans, { now: now + day * D, retinoidStart: now, adjust }).nights.retinoid, red = { rule: 'redness', at: now + 8 * D };
  check('calmed on day 8: one night fewer, and no climbing for as long as it lasts', [8, 20, 43, 70, 89].map(d => at(d, [red])).join() === '2,2,2,2,2', [8, 20, 43, 70, 89].map(d => at(d, [red])).join());
  const over = { ...red, undone: true, undoneAt: now + 50 * D }; check('when it is over the build-up goes on from where it stopped, with no jump', at(51, [over]) === 3 && at(57, [over]) === 4 && at(69, [over]) === 4 && at(70, [over]) === 5, [51, 57, 69, 70].map(d => at(d, [over])).join());
  const key = d => R.dayKey(now + d * D), done = Object.fromEntries([...Array(60).keys()].filter(d => d < 15 || d > 33).map(d => [key(d), { am: ['Cleanse'], pm: [] }])), used = (day, dn) => R.buildRoutine(ans, { now: now + day * D, retinoidStart: now, adjust: [], done: dn }).nights.retinoid;
  check('19 days away do not count as use: back on the same nights, not more', used(14, done) === 4 && used(34, done) === 4 && used(50, done) === 5, [14, 34, 50].map(d => used(d, done)).join());
  check('someone who never ticks builds up as before', used(34, {}) === 5 && used(34, undefined) === 5);
  check('without redness nothing changes', at(29, []) === 5 && at(29, [{ rule: 'redness', at: now + 5 * D, undone: true, undoneAt: now + 5 * D, declined: true }]) === 5); }

/* A blurred face is refused (31 Dec 2026; found missing from version 352 by the 90-day members, 2 Jan 2027). */
{ const S = await import('../js/skinscan.js'), w = 400, h = 500, lm = Array.from({ length: 478 }, () => ({ x: .5, y: .5, z: 0 })), { LM } = await import('../js/skincheck.js');
  lm[LM.eyeOuterA] = { x: .25, y: .4, z: 0 }; lm[LM.eyeOuterB] = { x: .75, y: .4, z: 0 }; lm[LM.mouthA] = { x: .35, y: .7, z: 0 }; lm[LM.mouthB] = { x: .65, y: .7, z: 0 };
  const img = f => { const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const [r, g, b] = f(i % w, i / w | 0); data.set([r, g, b, 255], i * 4); } return { data, width: w, height: h }; };
  const smooth = S.cheekDetail(img((x, y) => [120 + x / 7.3 + y / 9.1, 80 + x / 5.7 + y / 8.3, 60 + x / 6.1 + y / 7.9].map((v, i) => v + .2 * Math.sin(x * 12.9 + y * 78.2 + i))), lm);
  check('a face with no detail at all, only rounding and faint camera noise, is under the cut-off', smooth > .6 && smooth < S.FACE_SCAN.sharpMin, smooth);
  check('the cut-off stays under the least sharp real face measured (1.22 of 207)', S.FACE_SCAN.sharpMin <= 1.2); }
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
