// A scan that could not read something never says "Nothing stood out" (1 Jan 2027). Made-up numbers only.
globalThis.document ||= { addEventListener() {}, querySelector: () => null };
import fs from 'fs';
const S = await import('../js/skinscan.js'), SL = await import('../js/scalplive.js'), E = await import('../js/skin-escalation.js');
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${JSON.stringify(d)}`}`); };
const Z = ['forehead', 'nose', 'cheekL', 'cheekR', 'chin'], face = (o = {}) => ({ ...Object.fromEntries(Z.map(z => [z, { scores: { redness: 5, shine: 5, texture: 5, breakouts: 0, ...o }, counts: {} }])), underEyeL: { scores: { redness: 5, texture: 5, underEye: 0, ...('redness' in o ? { redness: o.redness } : {}), ...('texture' in o ? { texture: o.texture } : {}) }, counts: {} } });
const said = z => [S.heading?.(z), S.shortLine(z), ...S.resultLines(z)];

check('everything read, nothing high: "Nothing stood out" stays (control)', S.heading?.(face()) === 'Nothing stood out' && S.shortLine(face()) === 'Nothing stood out in this scan.', said(face()));
check('something high: "Areas to work on" stays (control)', S.heading?.(face({ redness: 80 })) === 'Areas to work on', said(face({ redness: 80 })));
for (const [n, z, want] of [['redness', face({ redness: null }), 'Redness could not be read'], ['texture', face({ texture: null }), 'Texture could not be read'], ['redness and texture', face({ redness: null, texture: null }), 'Redness and texture could not be read'], ['all three', face({ redness: null, shine: null, texture: null }), 'Redness, shine and texture could not be read']]) {
  check(`${n} not read: the heading says so`, S.heading?.(z) === want, said(z));
  check(`${n} not read: no line reassures, in the result, History or the Skin page`, !said(z).some(t => t == null || E.reassures(t)) && S.shortLine(z) === `${want}.`, said(z));
}
const one = face(); delete one.cheekL.scores.redness; // the looks disagreed on one cheek, so its redness was withheld
check('one cheek\'s redness withheld: not "Nothing stood out"', S.heading?.(one) === 'Redness could not be read everywhere' && !said(one).some(t => t == null || E.reassures(t)), said(one));
check('no zones at all: never reassures', !E.reassures(S.heading?.({}) ?? 'all clear') && !E.reassures(S.shortLine({})), said({}));
check('shine is never expected under the eye', S.heading?.(face()) === 'Nothing stood out');

const shot = (view, skin) => ({ view, skin, est: null }), ok = { flakes: 0, shine: 0, red: 5, why: null }, no = { why: 'contrast' };
check('scalp, both photos read, nothing high: "Nothing stood out" stays (control)', SL.heading?.([shot('crown', ok), shot('parting', ok), shot('front', { why: 'none' })], []) === 'Nothing stood out');
check('scalp, one of two photos not read: says so', SL.heading?.([shot('crown', ok), shot('parting', no)], []) === 'Some of your scalp could not be read', SL.heading?.([shot('crown', ok), shot('parting', no)], []));
check('scalp, no photo read: says so', SL.heading?.([shot('crown', no)], []) === 'Scalp skin not read this time');
check('scalp, something found: "Areas to work on" stays (control)', SL.heading?.([shot('crown', { ...ok, flakes: 9 })], [{ value: 90 }]) === 'Areas to work on');
for (const f of ['skincheck-ui.js', 'scalplive-ui.js']) check(`${f} uses the shared heading`, !/Nothing stood out/.test(fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8')));
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
