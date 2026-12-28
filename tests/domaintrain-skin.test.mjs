// Domain training, skin and hair (tools/domaintrain/skin.mjs): the quick scenario set through the routine builder, the
// clash checker, the skin-check suggestions and the hair plan. Fails on any violation type not in KNOWN.
// DOMAINTRAIN_FULL=1 runs the full set (about 20 s). Pure; node tests/domaintrain-skin.test.mjs.
import { runSkin, byType } from '../tools/domaintrain/skin.mjs';
import * as R from '../js/skinroutine.js';
import * as A from '../js/skinactives.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const KNOWN = {}; // empty since the 10 Dec 2026 fixes (docs/skin-evidence.md §9)

const t0 = Date.now(), full = process.env.DOMAINTRAIN_FULL === '1', out = runSkin({ full });
const types = byType(out.violations), secs = (Date.now() - t0) / 1000;
console.log(`domaintrain skin${full ? ' (full)' : ''}: ${out.cases} cases ${JSON.stringify(out.stats)}, ${types.length} violation types, ${secs.toFixed(1)} s`);
ok('many routines', out.stats.routine > 30000, out.stats);
ok('hair, clash and suggestion sets ran', out.stats.hair >= 2000 && out.stats.clash >= 1500 && out.stats.recommend > 5000, out.stats);
for (const t of types) ok(`no new violation: ${t.type}`, !!KNOWN[t.type], t.examples);
ok('quick set under 30 s (about 5 s on a quiet machine)', full || secs < 30, secs);

// Spot checks on the fixed rules.
const base = { type: 'combination', sensitive: 'no', concerns: ['breakouts', 'pigment', 'lines'], rx: ['none'] };
for (const preg of ['pregnant', 'trying', 'breastfeeding']) {
  const r = R.buildRoutine({ ...base, preg });
  ok(`${preg}: no retinoid step`, ![...r.am, ...r.pm].some(s => s.id === 'retinoid'));
  ok(`${preg}: no leave-on BHA`, !r.pm.some(s => s.id === 'bha'));
  ok(`${preg}: SPF last`, r.am.at(-1).id === 'spf');
}
const rxPreg = R.buildRoutine({ ...base, preg: 'pregnant', rx: ['retinoid'] });
// 13 Dec 2026 review (skin-genetics.md P0): the app never tells anyone to stop a prescribed medicine; it says to ask the prescriber.
ok('pregnant + prescribed retinoid: told to ask the prescriber', rxPreg.notes.some(n => /ask your prescriber/.test(n) && !/\bstop\b/i.test(n)) && /Ask your prescriber/.test(rxPreg.pm.find(s => s.id === 'rx').line), rxPreg.notes);
const sens = R.buildRoutine({ type: 'oily', sensitive: 'yes', concerns: ['pigment'], preg: 'no', rx: ['none'] });
// 23 Dec 2026: deliberate change. Azelaic acid (a medicine in the UAE) is no longer in the routine, so the order check now
// uses the two cosmetic morning treatments: vitamin C (thin) before niacinamide.
ok('thin to thick: vitamin C before niacinamide; no azelaic acid', R.buildRoutine({ type: 'oily', sensitive: 'no', concerns: ['pigment'], preg: 'no', rx: ['none'] }).am.filter(s => s.slot === 'treat').map(s => s.id).join('>') === 'vitc>niacinamide' && !sens.am.some(s => s.id === 'azelaic'), sens.am.map(s => s.id));
const red = R.buildRoutine({ ...base, preg: 'no' }, { adjust: [{ rule: 'redness' }] });
ok('one night: singular', !/\b1 nights\b/.test(red.pm.find(s => s.id === 'retinoid')?.freq.text || ''), red.pm.map(s => s.freq.text));
const teen = R.buildRoutine({ type: 'oily', sensitive: 'no', concerns: ['pores', 'dullness'], preg: 'no', rx: ['none'] }, { minor: true });
ok('under 18: no retinoid or AHA', ![...teen.am, ...teen.pm].some(s => ['retinoid', 'aha'].includes(s.id)));
ok('no retinoid: acid line has no retinoid clause', !/retinoid/i.test(teen.pm.find(s => s.id === 'bha')?.line + teen.pm.find(s => s.id === 'bha')?.freq.text), teen.pm);
const bha = A.checkClashes([{ name: 'BHA toner', when: 'pm', text: 'salicylic acid 2%' }, { name: 'SPF', when: 'am', text: 'sunscreen spf 50' }], { pregnant: true });
ok('clash: pregnancy + salicylic acid → check', bha.some(x => x.id === 'pregBha' && x.level === 'change'), bha.map(x => x.id));
ok('clash: no pregnancy → no BHA note', !A.checkClashes([{ name: 'BHA', when: 'pm', text: 'salicylic acid' }, { name: 'SPF', when: 'am', text: 'spf 30' }], {}).some(x => x.id === 'pregBha'));
ok('retinoid how-to: EU 0.3% cap', A.GUIDE.retinoid.how.some(h => /0\.3% retinol/.test(h)));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
